"""Jandarma Genel Komutanlığı. Varsayılan liste (son 100) ve yalnız o listedeki kişilerin detayları.

Sorgu formu ve listede olmayan kimlikler taranmaz (ARASTIRMA.md).
"""

import base64
import binascii
import json
import re

from selectolax.lexbor import LexborHTMLParser

from vefa_collector.ag import Istemci, KaynakHatasi, Yanit
from vefa_collector.metin import tarih_oku, temizle
from vefa_collector.sozlesme import Foto, Kayit

_LISTE = "/sehit/sehitsorgu"
# Sayfanın ekranda gösterdiği alanlar. Yanıtta başka ne gelirse gelsin saklanmaz.
_GOSTERILEN = ("sgkod", "adi", "soyadi", "rutbe", "olybrladi", "olmtrhstr", "olyyeradi", "ackozt", "sinif")
_ALANLAR = {
    "adi": "ad",
    "soyadi": "soyad",
    "rutbe": "rutbe",
    "olybrladi": "birlik",
    "olyyeradi": "sehadet_yeri",
    "ackozt": "olay",
}
_RESIM = re.compile(r"data:image/(jpe?g|png);base64,(.+)", re.S)
_IMZA = {"image/jpeg": b"\xff\xd8\xff", "image/png": b"\x89PNG\r\n\x1a\n"}


def _foto(src: str | None) -> Foto | None:
    m = _RESIM.fullmatch((src or "").strip())
    if not m:
        return None
    try:
        govde = base64.b64decode(re.sub(r"\s", "", m[2]), validate=True)
    except binascii.Error:
        return None
    for tur, imza in _IMZA.items():
        if govde.startswith(imza):
            return Foto(govde, tur)
    return None


class Jgk:
    kod = "jgk"
    kok = "https://vatandas.jandarma.gov.tr/"
    izinli_yollar = (_LISTE, _LISTE + "/Home/Sorgu")
    surum = "jgk-2"
    zorunlu = frozenset({"ad", "soyad", "kurum", "rutbe", "sehadet_tarihi"})

    def topla(self, istemci: Istemci) -> list[Yanit]:
        """Liste + detaylar tek JSON belgede birleşir; yalnız gösterilen alanlar kalır."""
        liste = istemci.iste(_LISTE)
        kisiler = []
        for satir in LexborHTMLParser(liste.govde.decode("utf-8")).css("#tblSehitListesi tbody tr"):
            bag, resim = satir.css_first("[data-target]"), satir.css_first("td img")
            kimlik = (bag.attributes.get("data-target") if bag else None) or ""
            if not re.fullmatch(r"[0-9]{1,10}", kimlik):
                raise KaynakHatasi("listede kimliksiz satır")
            y = istemci.iste(f"{_LISTE}/Home/Sorgu?SGKOD={kimlik}", yontem="POST", govde=int(kimlik))
            detay = json.loads(y.govde)
            if not isinstance(detay, dict) or str(detay.get("sgkod")) != kimlik:
                raise KaynakHatasi("detay başka kişiye ait ya da biçimi değişmiş")
            kisi = {a: detay[a] for a in _GOSTERILEN if detay.get(a) not in (None, "")}
            kisi["resim"] = resim.attributes.get("src") if resim else None
            kisiler.append(kisi)
        govde = json.dumps(kisiler, ensure_ascii=False, sort_keys=True).encode()
        return [Yanit(liste.url, 200, "application/json", govde)]

    def ayristir(self, yanit: Yanit) -> list[Kayit]:
        kayitlar: list[Kayit] = []
        for kisi in json.loads(yanit.govde):
            alanlar: dict[str, object] = {"kurum": self.kod}
            alintilar: dict[str, str] = {}
            for ham, alan in _ALANLAR.items():
                if deger := temizle(str(kisi.get(ham, ""))):
                    alanlar[alan] = deger
                    alintilar[alan] = deger
            # Kaynağın "adi" alanı soyadı da içeriyor: "Örnek KİŞİ" + "KİŞİ".
            ad, soyad = str(alanlar.get("ad", "")), str(alanlar.get("soyad", ""))
            if soyad and ad.endswith(" " + soyad):
                alanlar["ad"] = ad[: -len(soyad)].strip()
            # Detayda bu alanın başlığı açıkça "Şehadet Tarihi".
            ham_tarih = temizle(str(kisi.get("olmtrhstr", "")))
            if tarih := tarih_oku(ham_tarih, "sehadet"):
                alanlar["sehadet_tarihi"], alintilar["sehadet_tarihi"] = tarih, ham_tarih
            kayitlar.append(Kayit(str(kisi["sgkod"]), alanlar, alintilar, _foto(kisi.get("resim"))))
        return kayitlar
